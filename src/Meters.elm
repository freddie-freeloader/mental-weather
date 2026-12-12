module Meters exposing (Msg(..), effect, viewCoffee, viewWasser, viewZiggy)

import Html exposing (Html, button, div, h2, h3, li, p, span, text, ul)
import Html.Attributes exposing (attribute, class, disabled, style, type_)
import Html.Events exposing (onClick)
import Intent
import Json.Encode as Encode
import World


type Msg
    = CoffeeAdd
    | CoffeeUndo
    | WasserAdd
    | WasserUndo


effect : Msg -> Encode.Value
effect msg =
    case msg of
        CoffeeAdd ->
            Intent.tag "coffee" [ ( "action", Encode.string "add" ) ]

        CoffeeUndo ->
            Intent.tag "coffee" [ ( "action", Encode.string "undo" ) ]

        WasserAdd ->
            Intent.tag "wasser" [ ( "action", Encode.string "add" ) ]

        WasserUndo ->
            Intent.tag "wasser" [ ( "action", Encode.string "undo" ) ]


viewCoffee : World.Coffee -> Html Msg
viewCoffee coffee =
    div [ class "page" ]
        [ h2 [] [ text "Coffee" ]
        , p [ class "quiet" ] [ text "Note a cup when you have one." ]
        , div [ class "sheet center" ]
            [ div [ class "cups", attribute "aria-hidden" "true" ]
                (List.indexedMap (cup coffee.cups) (List.repeat 10 ()))
            , meter (String.fromInt coffee.cups ++ " of 10 cups") coffee.cups 10
            , p [ class "strong" ] [ text (String.fromInt coffee.cups ++ " / 10 cups") ]
            , p [ class "quiet" ] [ text coffee.note ]
            , if coffee.warning == "" then
                text ""

              else
                p [ class "warn" ] [ text coffee.warning ]
            ]
        , div [ class "row center" ]
            [ button [ type_ "button", class "btn", disabled (coffee.cups <= 0), onClick CoffeeUndo ] [ text "Undo last" ]
            , button [ type_ "button", class "btn btn-primary", disabled (coffee.cups >= 10), onClick CoffeeAdd ] [ text "+ Cup" ]
            ]
        , h3 [] [ text "Today's events" ]
        , if coffee.cups == 0 then
            p [] [ text "No coffee logged yet." ]

          else
            ul [ class "plain-list" ] (List.map (\event -> li [] [ text event ]) coffee.events)
        ]


viewWasser : World.Wasser -> Html Msg
viewWasser wasser =
    div [ class "page" ]
        [ h2 [] [ text "Water" ]
        , p [ class "quiet" ] [ text "Mark a glass when you drink one. There is no number you have to reach." ]
        , div [ class "sheet center" ]
            [ p [ class "big-count" ] [ text (String.fromInt wasser.glasses ++ " / 20") ]
            , meter "Glasses of water today" wasser.glasses 20
            , p [ class "quiet" ] [ text wasser.note ]
            , div [ class "row center" ]
                [ button [ type_ "button", class "btn icon-btn", attribute "aria-label" "Remove water glass", disabled (wasser.glasses <= 0), onClick WasserUndo ] [ text "–" ]
                , button [ type_ "button", class "btn icon-btn", attribute "aria-label" "Add water glass", onClick WasserAdd ] [ text "+" ]
                ]
            ]
        ]


viewZiggy : Maybe World.Ziggy -> Html msg
viewZiggy reading =
    div [ class "page sheet center" ]
        [ h2 [] [ text "Ziggy" ]
        , p [ class "quiet" ] [ text "A small reading of today's check-in." ]
        , case reading of
            Nothing ->
                p [] [ text "Fill in a check-in today, whenever you are ready." ]

            Just ziggy ->
                div []
                    [ meter "Ziggy level" ziggy.level 10
                    , p [ class "big-count", attribute "aria-label" ("Ziggy level " ++ String.fromInt ziggy.level ++ " of 10") ]
                        [ text (String.fromInt ziggy.level ++ " / 10") ]
                    , p [ class "quiet" ] [ text ziggy.message ]
                    ]
        ]


cup : Int -> Int -> () -> Html msg
cup filled index _ =
    span
        [ class
            (if index < filled then
                "cup"

             else
                "cup dim"
            )
        ]
        [ text "☕" ]


meter : String -> Int -> Int -> Html msg
meter label value max =
    let
        width =
            if max == 0 then
                "0%"

            else
                String.fromInt (round (toFloat value / toFloat max * 100)) ++ "%"
    in
    div
        [ class "meter"
        , attribute "role" "progressbar"
        , attribute "aria-label" label
        , attribute "aria-valuemin" "0"
        , attribute "aria-valuemax" (String.fromInt max)
        , attribute "aria-valuenow" (String.fromInt value)
        ]
        [ span [ style "width" width ] [] ]
