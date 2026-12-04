module Welcome exposing (view)

{-| The first visit. The words stay here. The bridge stores that the visit happened.

@docs view

-}

import Flowers.Button as Button
import Html exposing (Html, div, h1, p, text)
import Html.Attributes exposing (class)
import Html.Events exposing (onClick)
import PansyMark


{-| `onBegin` opens today's check-in.
-}
view : msg -> Html msg
view onBegin =
    div [ class "welcome" ]
        [ PansyMark.view
        , h1 [] [ text "Welcome" ]
        , p [ class "lede" ]
            [ text "Ophelia's Pansies is a quiet place to check in with your thoughts and feelings." ]
        , p [ class "lede" ]
            [ text "Pansies, that's for thoughts. Note the morning, note the evening, and see what today resembles." ]
        , p [ class "lede" ]
            [ text "Your notes stay in this browser. Nothing is sent away." ]
        , div [ class "actions" ]
            [ Button.view Button.Primary [ onClick onBegin ] [ text "Begin today's check-in" ] ]
        ]
